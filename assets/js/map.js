// Singapore map on the Northern Shift page. Simulated patients travel to
// emergency departments, a hospital opens in the north, and the map becomes a
// treatment area (the north) and a control area (around Singapore General
// Hospital). The other areas are left out. Nothing here is patient data.
(() => {
  const root = document.querySelector("[data-map]");
  if (!root) return;
  const W = 1145, H = 662, EVENT = 26, WEEKS = 52;
  // label: where the name sits relative to the marker
  const HOSPITALS = {
    woodlands: { name: "Woodlands", full: "Woodlands Hospital", cluster: "NHG Health", x: 433, y: 146, label: "b" },
    ktph: { name: "Khoo Teck Puat", full: "Khoo Teck Puat Hospital", cluster: "NHG Health", x: 541, y: 147, label: "r" },
    sengkang: { name: "Sengkang", full: "Sengkang General Hospital", cluster: "SingHealth", x: 676, y: 218, label: "b" },
    changi: { name: "Changi", full: "Changi General Hospital", cluster: "SingHealth", x: 814, y: 353, label: "b" },
    ttsh: { name: "Tan Tock Seng", full: "Tan Tock Seng Hospital", cluster: "NHG Health", x: 559, y: 400, label: "b" },
    sgh: { name: "Singapore General", full: "Singapore General Hospital", cluster: "SingHealth", x: 532, y: 502, label: "r" },
    nuh: { name: "National University", full: "National University Hospital", cluster: "NUHS", x: 405, y: 467, label: "b" },
    ntfgh: { name: "Ng Teng Fong", full: "Ng Teng Fong General Hospital", cluster: "NUHS", x: 313, y: 369, label: "b" },
  };
  // Where simulated patients start: town centres with a rough population weight, [x, y, weight].
  const TOWNS = [[414, 116, 20], [449, 104, 8], [383, 133, 7], [336, 145, 2.5], [225, 158, 1.2], [496, 87, 10], [535, 133, 22], [309, 244, 19], [373, 261, 14], [324, 327, 16], [213, 339, 26], [304, 369, 8], [360, 418, 9], [446, 459, 10], [500, 494, 15], [550, 499, 3], [569, 366, 12], [564, 327, 9], [559, 280, 16], [618, 317, 12], [667, 278, 23], [680, 226, 25], [707, 197, 19], [815, 273, 15], [803, 324, 27], [766, 393, 28], [663, 408, 12], [608, 428, 10], [545, 403, 5], [434, 378, 8], [709, 447, 5]];
  const TOUR = ["woodlands", "sgh", "changi", "ntfgh", "sengkang", "ttsh", "ktph", "nuh"];
  const STUDIED = "sgh";
  const moving = document.documentElement.classList.contains("motion");

  const view = root.querySelector(".map-view");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  canvas.setAttribute("aria-hidden", "true");
  view.append(canvas);

  /* ---------- Areas ---------- */
  const areas = Object.fromEntries([...root.querySelectorAll("path[data-near]")].map((el) => {
    const near = el.dataset.near;
    return [near, { el, near, before: el.dataset.before, north: near === "woodlands", shape: new Path2D(el.getAttribute("d")), towns: [] }];
  }));
  const weighted = (list, weight) => {
    let r = Math.random() * list.reduce((s, v) => s + weight(v), 0);
    return list.find((v) => (r -= weight(v)) <= 0) ?? list[0];
  };
  const flat = document.createElement("canvas").getContext("2d");
  const areaAt = (x, y) => Object.values(areas).find((a) => flat.isPointInPath(a.shape, x, y));
  for (const t of TOWNS) areaAt(t[0], t[1])?.towns.push(t);
  const home = (towns) => {
    const t = weighted(towns, (v) => v[2]);
    for (let i = 0; i < 12; i++) {
      const r = 44 * Math.sqrt(Math.random()), q = Math.random() * 6.283;
      const p = [t[0] + r * Math.cos(q), t[1] + r * Math.sin(q)], a = areaAt(...p);
      if (a) return { a, p };
    }
    return { a: areaAt(t[0], t[1]), p: [t[0], t[1]] };
  };
  const elsewhere = Object.values(areas).filter((a) => !a.north).flatMap((a) => a.towns);

  /* ---------- Hospitals ---------- */
  let active = "woodlands", step = 0;
  for (const [id, h] of Object.entries(HOSPITALS)) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `hospital at-${h.label}${id === STUDIED ? " ours" : ""}`;
    b.style.left = `${(h.x / W) * 100}%`;
    b.style.top = `${(h.y / H) * 100}%`;
    b.setAttribute("aria-label", `${h.name} ${h.cluster}: show the area around ${h.full}`);
    b.innerHTML = `<i></i><span><b>${h.name}</b> <small>${h.cluster}</small></span>`;
    b.addEventListener("click", () => { auto = false; go(0, id); });
    h.el = b;
    view.append(b);
  }

  /* ---------- Simulated patients ---------- */
  // The share of northern patients using the studied hospital falls from 30% to 21%, a 30% drop.
  const choose = (a) => {
    const r = Math.random();
    if (step === 0) return r < 0.92 ? a.near : a.before;
    if (!a.north) return r < 0.85 ? (a.near === "woodlands" ? a.before : a.near) : a.before === "woodlands" ? "ktph" : a.before;
    if (r < (step === 1 ? 0.3 : 0.21)) return STUDIED;
    if (step === 1) return r < 0.8 ? "ktph" : r < 0.92 ? "ttsh" : "sengkang";
    return r < 0.87 ? "woodlands" : "ktph";
  };
  const send = (d, from, to, k = 0) => {
    const h = HOSPITALS[to], dx = h.x - from[0], dy = h.y - from[1], far = Math.hypot(dx, dy);
    const bend = (Math.random() - 0.5) * 0.5;
    Object.assign(d, { from, to, k, mid: [from[0] + dx / 2 - dy * bend, from[1] + dy / 2 + dx * bend], rate: 1 / (1.8 + far / 130 + Math.random()) });
  };
  const spawn = (d, k) => {
    const focus = Math.random() < (step === 0 ? 0.3 : 0.4);
    const { a, p } = home(focus ? areas[step === 0 ? active : "woodlands"].towns : step === 0 ? TOWNS : step === 3 && Math.random() < 0.6 ? areas[STUDIED].towns : elsewhere);
    d.north = a.north;
    d.control = a.near === STUDIED;
    send(d, p, choose(a), k);
  };
  const dots = Array.from({ length: innerWidth < 760 ? 190 : 340 }, () => ({}));
  const spot = (d, k) => {
    const e = k * k * (3 - 2 * k), u = 1 - e, h = HOSPITALS[d.to];
    return [u * u * d.from[0] + 2 * u * e * d.mid[0] + e * e * h.x, u * u * d.from[1] + 2 * u * e * d.mid[1] + e * e * h.y];
  };

  let scale = 1, colors = {};
  const readColors = () => {
    const probe = document.createElement("i");
    root.append(probe);
    for (const c of ["accent", "control"]) { probe.style.color = `var(--${c})`; colors[c] = getComputedStyle(probe).color; }
    probe.remove();
  };
  const fit = () => {
    const r = Math.min(devicePixelRatio || 1, 2), w = view.clientWidth;
    scale = w / W;
    canvas.width = w * r; canvas.height = view.clientHeight * r;
    ctx.setTransform(r * scale, 0, 0, r * scale, 0, 0);
    paint();
  };
  let ring = 9;
  function paint() {
    ctx.clearRect(0, 0, W, H);
    const unit = 1 / scale;
    ctx.lineCap = "round";
    for (const d of dots) {
      if (!d.from) continue;
      const blue = step === 0 ? d.to === active : d.north;
      const counted = step < 3 || (d.to === STUDIED && (d.north || d.control));
      const [x, y] = spot(d, d.k), [tx, ty] = spot(d, Math.max(0, d.k - 0.07));
      const fade = Math.min(1, d.k * 8, (1 - d.k) * 10);
      ctx.fillStyle = ctx.strokeStyle = blue ? colors.accent : colors.control;
      ctx.globalAlpha = fade * (counted ? (blue || step === 3 ? 1 : 0.75) : 0.07);
      ctx.beginPath();
      ctx.arc(x, y, (blue ? 2.5 : 2) * unit, 0, 6.283);
      ctx.fill();
      ctx.globalAlpha *= 0.4;
      ctx.lineWidth = 1.5 * unit;
      ctx.beginPath();
      ctx.moveTo(tx, ty); ctx.lineTo(x, y);
      ctx.stroke();
    }
    // Ripples when the hospital opens
    for (const delay of [0, 0.35, 0.7]) {
      const k = (ring - delay) / 1.6;
      if (k <= 0 || k >= 1) continue;
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2.5 * unit;
      ctx.beginPath();
      ctx.arc(HOSPITALS.woodlands.x, HOSPITALS.woodlands.y, 20 + k * 230, 0, 6.283);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Chart: visits to the studied hospital, built up by the steps ---------- */
  const plot = root.querySelector(".map-plot");
  const wave = (seed, t) => 3 * Math.sin(t / 3.1 + seed) + 2 * Math.sin(t * 1.9 + seed * 7) + 1.4 * Math.sin(t * 4.3 + seed * 3);
  const other = Array.from({ length: WEEKS }, (_, t) => 100 + t * 0.12 + wave(1, t) * 0.5);
  const expected = Array.from({ length: WEEKS }, (_, t) => 100 + t * 0.12 + wave(1, t) * 0.35 + wave(4, t) * 0.45);
  const seen = expected.map((v, t) => (t < EVENT ? v : v * (1 - 0.3 * Math.min(1, (t - EVENT + 1) / 4))));
  const PW = 360, PH = 190;
  const px = (t) => 4 + (t / (WEEKS - 1)) * 290, py = (v) => 20 + ((116 - v) / 58) * 142;
  const trace = (a, from = 0, to = WEEKS) => a.slice(from, to).map((v, i) => `${i ? "L" : "M"}${px(i + from).toFixed(1)} ${py(v).toFixed(1)}`).join("");
  const back = seen.map((v, t) => `L${px(t).toFixed(1)} ${py(v).toFixed(1)}`).slice(EVENT).reverse().join("");
  const mid = (py(expected[WEEKS - 1]) + py(seen[WEEKS - 1])) / 2;
  plot.innerHTML = `<svg viewBox="0 0 ${PW} ${PH}" role="img" aria-label="Simulated weekly emergency visits to Singapore General Hospital. Visits from the north and from the area around the hospital move together until a hospital opens in the north. Visits from the north then fall 30% below the expected path, while visits from the area around the hospital carry on.">
    <line class="grid" x1="4" x2="294" y1="${PH - 24}" y2="${PH - 24}"/>
    <text x="4" y="${PH - 6}">Week 1</text><text x="294" y="${PH - 6}" text-anchor="end">Week 52</text>
    <g class="late"><line class="event" x1="${px(EVENT - 0.5)}" x2="${px(EVENT - 0.5)}" y1="16" y2="${PH - 24}"/><text x="${px(EVENT - 0.5)}" y="10" text-anchor="middle">Woodlands opens</text></g>
    <path class="gap-fill end" d="${trace(expected, EVENT)}${back}Z"/>
    <path class="s cf end" d="${trace(expected, EVENT)}"/>
    <path class="s control" pathLength="1" d="${trace(other, 0, EVENT)}"/><path class="s treated" pathLength="1" d="${trace(seen, 0, EVENT)}"/>
    <path class="s control late" pathLength="1" d="${trace(other, EVENT - 1)}"/><path class="s treated late" pathLength="1" d="${trace(seen, EVENT - 1)}"/>
    <g class="end"><path class="bracket" d="M298 ${py(expected[WEEKS - 1])}h5V${py(seen[WEEKS - 1])}h-5"/><text class="strong" x="309" y="${mid + 5}">\u221230%</text></g></svg>`;

  /* ---------- Steps ---------- */
  const items = [...root.querySelectorAll(".map-steps li")];
  items.forEach((li, i) => {
    const title = li.querySelector("h3"), b = document.createElement("button");
    b.type = "button";
    b.textContent = title.textContent;
    title.replaceChildren(b);
    b.addEventListener("click", () => { auto = false; go(i); });
  });
  root.classList.add("ready");

  let auto = moving, wait = 0;
  function go(next, hospital) {
    const was = step;
    step = next;
    wait = 0;
    if (hospital) active = hospital;
    root.dataset.step = step;
    items.forEach((li, i) => {
      li.querySelector("p").hidden = i !== step;
      li.querySelector("button").toggleAttribute("aria-current", i === step);
      if (i === step) li.querySelector("button").setAttribute("aria-current", "step");
    });
    for (const a of Object.values(areas)) a.el.classList.toggle("lit", step === 0 ? a.near === active : step > 1 && a.north);
    areas[STUDIED].el.classList.toggle("control", step === 3);
    for (const [id, h] of Object.entries(HOSPITALS)) {
      h.el.classList.toggle("on", step === 0 ? id === active : id === "woodlands");
      h.el.classList.toggle("out", step === 3 && id !== "woodlands" && id !== STUDIED);
    }
    if (step === 2 && was !== 2 && moving) ring = 0;
    for (const d of dots) {
      if (!d.from) continue;
      if (!moving) spawn(d, Math.random());
      // Some northern patients already on their way turn towards the new hospital.
      else if (step === 2 && was === 1 && d.north && d.k < 0.8 && Math.random() < 0.4) send(d, spot(d, d.k), "woodlands", 0.12);
      else if (step === 1 && d.to === "woodlands") spawn(d, Math.random() * 0.5);
      else if (step === 0 && Math.random() < 0.3) spawn(d, 0);
    }
    if (!moving) paint();
  }

  /* ---------- Run only while on screen ---------- */
  let running = false, paused = false, last = 0, tour = 0;
  const pause = root.querySelector(".map-pause");
  const tick = (now) => {
    if (!running || paused) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    ring += dt;
    for (const d of dots) if ((d.k += d.rate * dt) >= 1) spawn(d, 0);
    if (auto) {
      wait += dt;
      if (step === 0 && wait > 2.2) { tour += 1; tour < 4 ? go(0, TOUR[tour]) : go(1); }
      else if ((step === 1 && wait > 6) || (step === 2 && wait > 7)) go(step + 1);
      else if (step === 3) auto = false;
    }
    paint();
    requestAnimationFrame(tick);
  };
  const start = () => { last = performance.now(); requestAnimationFrame(tick); };

  readColors();
  for (const d of dots) spawn(d, Math.random());
  go(0);
  fit();
  // Hold the steps at their tallest so the page below does not jump as they change.
  const list = root.querySelector(".map-steps"), texts = items.map((li) => li.querySelector("p"));
  const hold = () => {
    const now = texts.findIndex((p) => !p.hidden);
    list.style.minHeight = "";
    const heights = texts.map((_, i) => { texts.forEach((p, j) => (p.hidden = i !== j)); return list.offsetHeight; });
    texts.forEach((p, j) => (p.hidden = j !== now));
    list.style.minHeight = `${Math.max(...heights)}px`;
  };
  hold();
  document.fonts.ready.then(hold);
  let width = view.clientWidth;
  new ResizeObserver(() => { fit(); if (view.clientWidth !== width) { width = view.clientWidth; hold(); } }).observe(view);
  const recolor = () => { readColors(); paint(); };
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", recolor);
  if (!moving) return;
  pause.hidden = false;
  pause.addEventListener("click", () => {
    paused = !paused;
    pause.textContent = paused ? "Resume motion" : "Pause motion";
    if (!paused && running) start();
  });
  new IntersectionObserver(([e]) => {
    const was = running;
    running = e.isIntersecting;
    if (running && !was && !paused) start();
  }, { threshold: 0.25 }).observe(view);
})();
