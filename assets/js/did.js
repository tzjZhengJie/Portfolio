// Difference-in-differences chart on simulated data.
// <div class="did" data-did> draws a static example; adding a #did-controls
// form on the same page turns it into the interactive simulator.
(() => {
  const WEEKS = 52;
  const EVENT = 30;
  const DEFAULTS = { effect: -34, shared: 18, drift: 0, noise: 3 };

  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const signed = (v) => {
    const r = Math.round(v);
    return r === 0 ? "0" : (r > 0 ? "+" : "\u2212") + Math.abs(r);
  };

  function simulate({ effect, shared, drift, noise }, seed) {
    const next = random(seed);
    const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
    const control = [], treated = [];
    for (let t = 0; t < WEEKS; t++) {
      const common = (shared * t) / (WEEKS - 1) + 4 * Math.sin(t / 4);
      control.push(90 + common + noise * normal());
      treated.push(142 + common + (drift * t) / (WEEKS - 1) + (t >= EVENT ? effect : 0) + noise * normal());
    }
    const pre = (a) => mean(a.slice(0, EVENT));
    const post = (a) => mean(a.slice(EVENT));
    const gap = pre(treated) - pre(control);
    const counterfactual = control.map((v) => v + gap);

    // Slope of the treated-minus-control gap before the event, with its t statistic.
    const diff = treated.slice(0, EVENT).map((v, i) => v - control[i]);
    const mx = (EVENT - 1) / 2, my = mean(diff);
    const sxx = diff.reduce((s, _, i) => s + (i - mx) ** 2, 0);
    const slope = diff.reduce((s, v, i) => s + (i - mx) * (v - my), 0) / sxx;
    const sse = diff.reduce((s, v, i) => s + (v - my - slope * (i - mx)) ** 2, 0);
    const t = slope / Math.sqrt(sse / (EVENT - 2) / sxx);

    return {
      control, treated, counterfactual,
      beforeAfter: post(treated) - pre(treated),
      groups: post(treated) - post(control),
      did: post(treated) - pre(treated) - (post(control) - pre(control)),
      diverging: Math.abs(t) > 2.05,
    };
  }

  // The home page scroll story draws the same numbers.
  window.DID = { simulate, DEFAULTS, EVENT, WEEKS };

  function mount(root) {
    const plot = root.querySelector(".plot");
    const form = document.getElementById("did-controls");
    let seed = 11, data, geometry, active = null;
    let first = true;

    const params = () =>
      form
        ? Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, Number(form.elements[k].value)]))
        : DEFAULTS;

    const svgHost = document.createElement("div");
    const tip = document.createElement("div");
    tip.className = "tip";
    tip.hidden = true;
    plot.append(svgHost, tip);

    function draw() {
      const width = plot.clientWidth;
      if (!width) return;
      const narrow = width < 560;
      const height = narrow ? 290 : form ? 400 : 380;
      const m = { top: 26, right: narrow ? 46 : 92, bottom: 30, left: 36 };
      const all = [...data.control, ...data.treated, ...data.counterfactual.slice(EVENT)];
      const lo = Math.floor((Math.min(...all) - 4) / 20) * 20;
      const hi = Math.ceil((Math.max(...all) + 4) / 20) * 20;
      const x = (t) => m.left + (t / (WEEKS - 1)) * (width - m.left - m.right);
      const y = (v) => m.top + ((hi - v) / (hi - lo)) * (height - m.top - m.bottom);
      const path = (a, from = 0) =>
        a.slice(from).map((v, i) => `${i ? "L" : "M"}${x(i + from).toFixed(1)} ${y(v).toFixed(1)}`).join("");
      const step = hi - lo > 120 ? 40 : 20;

      let s = "";
      for (let v = lo; v <= hi; v += step)
        s += `<line class="grid" x1="${m.left}" x2="${width - m.right}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.left - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
      for (const w of narrow ? [1, 31, 52] : [1, 11, 21, 31, 41, 52])
        s += `<text x="${x(w - 1)}" y="${height - 8}" text-anchor="${w === 1 ? "start" : "middle"}">${w === 1 ? "Week 1" : w}</text>`;

      const back = data.treated.map((v, i) => [x(i), y(v)]).slice(EVENT).reverse().map((p) => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
      s += `<path class="gap-fill" d="${path(data.counterfactual, EVENT)}${back}Z"/>`;
      const ex = (x(EVENT - 1) + x(EVENT)) / 2;
      s += `<line class="event" x1="${ex}" x2="${ex}" y1="${m.top - 6}" y2="${height - m.bottom}"/><text x="${ex - 8}" y="${m.top - 10}" text-anchor="end">Something changes</text>`;
      s += `<path class="s control" pathLength="1" d="${path(data.control)}"/>`;
      s += `<path class="s cf" d="${path(data.counterfactual, EVENT)}"/>`;
      s += `<path class="s treated" pathLength="1" d="${path(data.treated)}"/>`;

      // Bracket the average post-event gap at the right edge.
      const tail = mean(data.counterfactual.slice(-6));
      const a = y(tail), b = y(tail + data.did), bx = x(WEEKS - 1) + 10;
      s += `<path class="bracket" d="M${bx - 4} ${a}H${bx}V${b}H${bx - 4}"/>`;
      s += `<text class="strong" x="${bx + 7}" y="${(a + b) / 2 + 5}">${signed(data.did)}</text>`;
      if (!narrow) s += `<text x="${bx + 7}" y="${(a + b) / 2 + 22}">effect</text>`;
      s += `<g class="hover"></g>`;

      const focused = svgHost.contains(document.activeElement);
      svgHost.innerHTML = `<svg viewBox="0 0 ${width} ${height}" height="${height}" role="img" tabindex="0" class="${first ? "draw" : ""}" aria-label="Simulated weekly counts for a treated group and a comparison group over 52 weeks. After week 30 the treated group moves away from its expected path. Estimated effect: ${signed(data.did)}. Use the left and right arrow keys to read each week.">${s}</svg>`;
      geometry = { x, y, m, width, height };
      const svg = svgHost.firstChild;
      if (focused) svg.focus({ preventScroll: true });
      svg.addEventListener("pointermove", (e) => {
        const px = e.clientX - svg.getBoundingClientRect().left;
        show(Math.round(((px - m.left) / (width - m.left - m.right)) * (WEEKS - 1)));
      });
      svg.addEventListener("pointerleave", hide);
      svg.addEventListener("blur", hide);
      svg.addEventListener("keydown", (e) => {
        const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (d) { e.preventDefault(); show((active ?? EVENT) + d); }
      });
    }

    function show(i) {
      active = i = Math.max(0, Math.min(WEEKS - 1, i));
      const { x, y, m, width, height } = geometry;
      const after = i >= EVENT;
      const dot = (name, v) => `<circle class="dot ${name}" cx="${x(i)}" cy="${y(v)}" r="5"/>`;
      svgHost.querySelector(".hover").innerHTML =
        `<line class="cross" x1="${x(i)}" x2="${x(i)}" y1="${m.top}" y2="${height - m.bottom}"/>` +
        dot("control", data.control[i]) + (after ? dot("cf", data.counterfactual[i]) : "") + dot("treated", data.treated[i]);
      const row = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
      tip.innerHTML =
        `<strong>Week ${i + 1}</strong>` + row("Treated", Math.round(data.treated[i])) +
        (after ? row("Expected", Math.round(data.counterfactual[i])) : "") +
        row("Comparison", Math.round(data.control[i])) +
        (after ? row("Gap", signed(data.treated[i] - data.counterfactual[i])) : "");
      tip.hidden = false;
      const left = x(i) + 14 + tip.offsetWidth > width ? x(i) - 14 - tip.offsetWidth : x(i) + 14;
      tip.style.transform = `translate(${Math.max(0, left)}px, ${m.top + 4}px)`;
    }
    function hide() {
      active = null;
      tip.hidden = true;
      const g = svgHost.querySelector(".hover");
      if (g) g.innerHTML = "";
    }

    function readout(p) {
      const set = (id, v) => (document.getElementById(id).textContent = v);
      for (const k of Object.keys(DEFAULTS)) form.elements[k + "-out"].value = k === "noise" ? p[k] : signed(p[k]);
      const rows = { before: data.beforeAfter, groups: data.groups, did: data.did };
      set("r-truth", signed(p.effect));
      for (const [k, v] of Object.entries(rows)) {
        set(`r-${k}`, signed(v));
        set(`e-${k}`, signed(Math.round(v) - p.effect));
      }
      set("verdict", data.diverging
        ? "The two groups were already drifting apart before the change, so the comparison group is a poor stand-in. Difference-in-differences is biased here, and I would not report this number."
        : "Before the change, the gap between the groups shows no clear trend, so the comparison group is a plausible stand-in for what would have happened.");
      document.getElementById("did-rows").innerHTML = data.treated
        .map((v, i) => `<tr><td>${i + 1}</td><td>${Math.round(v)}</td><td>${i >= EVENT ? Math.round(data.counterfactual[i]) : "\u2013"}</td><td>${Math.round(data.control[i])}</td></tr>`)
        .join("");
    }

    let frame = 0;
    function update(animate = false) {
      hide();
      cancelAnimationFrame(frame);
      const p = params();
      const from = data;
      const to = simulate(p, seed);
      data = to;
      if (form) readout(p);
      if (!animate || !from || !document.documentElement.classList.contains("motion")) return draw();
      const start = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - start) / 600);
        const e = 1 - (1 - k) ** 3;
        const mix = (a, b) => a + (b - a) * e;
        data = k === 1 ? to : {
          ...to,
          did: mix(from.did, to.did),
          ...Object.fromEntries(["control", "treated", "counterfactual"].map((n) => [n, to[n].map((v, i) => mix(from[n][i], v))])),
        };
        draw();
        if (k < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }

    if (form) {
      form.addEventListener("input", () => { first = false; update(); });
      form.addEventListener("submit", (e) => e.preventDefault());
      form.addEventListener("reset", () => { seed = 11; setTimeout(() => update(true)); });
      document.getElementById("resample").addEventListener("click", () => { first = false; seed += 1; update(true); });
    }
    if (form && document.documentElement.classList.contains("motion")) {
      // Hold the line-drawing animation until the chart is on screen.
      const seen = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect();
        plot.classList.remove("hold");
      }, { threshold: 0.4 });
      plot.classList.add("hold");
      seen.observe(plot);
    }
    update();
    let last = plot.clientWidth;
    new ResizeObserver(() => {
      if (plot.clientWidth === last) return;
      last = plot.clientWidth;
      first = false;
      hide();
      draw();
    }).observe(plot);
  }

  document.querySelectorAll("[data-did]").forEach(mount);
})();
