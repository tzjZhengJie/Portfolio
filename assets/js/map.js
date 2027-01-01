// Singapore map on the causal inference page. Simulated patients travel to
// emergency departments, a hospital opens in the north, and the map becomes a
// treatment area and a comparison area. Nothing here is patient data.
(() => {
  const root = document.querySelector("[data-map]");
  if (!root) return;
  const W = 1145, H = 709, EVENT = 26, WEEKS = 52;
  // label: where the name sits relative to the marker
  const HOSPITALS = {
    woodlands: { name: "Woodlands", full: "Woodlands Hospital", cluster: "NHG Health", x: 368, y: 198, label: "b" },
    ktph: { name: "Khoo Teck Puat", full: "Khoo Teck Puat Hospital", cluster: "NHG Health", x: 508, y: 178, label: "b" },
    sengkang: { name: "Sengkang", full: "Sengkang General Hospital", cluster: "SingHealth", x: 708, y: 212, label: "b" },
    changi: { name: "Changi", full: "Changi General Hospital", cluster: "SingHealth", x: 862, y: 258, label: "b" },
    ttsh: { name: "Tan Tock Seng", full: "Tan Tock Seng Hospital", cluster: "NHG Health", x: 579, y: 388, label: "t" },
    sgh: { name: "Singapore General", full: "Singapore General Hospital", cluster: "SingHealth", x: 596, y: 472, label: "r" },
    nuh: { name: "National University", full: "National University Hospital", cluster: "NUHS", x: 440, y: 488, label: "b" },
    ntfgh: { name: "Ng Teng Fong", full: "Ng Teng Fong General Hospital", cluster: "NUHS", x: 322, y: 436, label: "b" },
  };
  const TOUR = ["woodlands", "sgh", "changi", "ntfgh", "sengkang", "ttsh", "ktph", "nuh"];
  const SINGHEALTH = ["sengkang", "sgh", "changi"];
  const moving = document.documentElement.classList.contains("motion");

  const view = root.querySelector(".map-view");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  canvas.setAttribute("aria-hidden", "true");
  view.append(canvas);

  /* ---------- Areas ---------- */
  const areas = [...root.querySelectorAll("path[data-near]")].map((el) => {
    const points = el.getAttribute("d").slice(1, -1).split("L").map((p) => p.split(" ").map(Number));
    const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return { el, points, box, near: el.dataset.near, before: el.dataset.before, north: el.dataset.near === "woodlands", size: Math.sqrt((box[2] - box[0]) * (box[3] - box[1])) };
  });
  const north = areas.filter((a) => a.north), rest = areas.filter((a) => !a.north);
  for (const a of north) {
    const x = (a.box[0] + a.box[2]) / 2, y = (a.box[1] + a.box[3]) / 2;
    a.el.style.setProperty("--wave", `${Math.round(Math.hypot(x - 368, y - 198) * 4)}ms`);
  }
  const inside = ([x, y], pts) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++)
      if (pts[i][1] > y !== pts[j][1] > y && x < ((pts[j][0] - pts[i][0]) * (y - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c;
    return c;
  };
  const weighted = (list, weight) => {
    let r = Math.random() * list.reduce((s, v) => s + weight(v), 0);
    return list.find((v) => (r -= weight(v)) <= 0) ?? list[0];
  };
  const home = (list) => {
    const a = weighted(list, (v) => v.size);
    for (let i = 0; i < 30; i++) {
      const p = [a.box[0] + Math.random() * (a.box[2] - a.box[0]), a.box[1] + Math.random() * (a.box[3] - a.box[1])];
      if (inside(p, a.points)) return { a, p };
    }
    return { a, p: a.points[0] };
  };

  /* ---------- Hospitals ---------- */
  let active = "woodlands", step = 0;
  for (const [id, h] of Object.entries(HOSPITALS)) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `hospital at-${h.label}${h.cluster === "SingHealth" ? " ours" : ""}`;
    b.style.left = `${(h.x / W) * 100}%`;
    b.style.top = `${(h.y / H) * 100}%`;
    b.setAttribute("aria-label", `${h.name} ${h.cluster}: show the area around ${h.full}`);
    b.innerHTML = `<i></i><span><b>${h.name}</b> <small>${h.cluster}</small></span>`;
    b.addEventListener("click", () => { auto = false; go(0, id); });
    h.el = b;
    view.append(b);
  }

  /* ---------- Simulated patients ---------- */
  // The share of northern patients using SingHealth falls from 45% to 31.5%, a 30% drop.
  const choose = (a) => {
    const r = Math.random();
    if (step === 0) return r < 0.92 ? a.near : a.before;
    if (!a.north) return r < 0.85 ? (a.near === "woodlands" ? a.before : a.near) : a.before === "woodlands" ? "ktph" : a.before;
    if (r < (step === 1 ? 0.45 : 0.315)) return weighted(SINGHEALTH, (h) => ({ sengkang: 4, sgh: 4, changi: 2 })[h]);
    if (step === 1) return r < 0.85 ? "ktph" : "ttsh";
    return r < 0.87 ? "woodlands" : "ktph";
  };
  const send = (d, from, to, k = 0) => {
    const h = HOSPITALS[to], dx = h.x - from[0], dy = h.y - from[1], far = Math.hypot(dx, dy);
    const bend = (Math.random() - 0.5) * 0.5;
    Object.assign(d, { from, to, k, mid: [from[0] + dx / 2 - dy * bend, from[1] + dy / 2 + dx * bend], rate: 1 / (1.8 + far / 130 + Math.random()) });
  };
  const spawn = (d, k) => {
    const focus = Math.random() < (step === 0 ? 0.3 : 0.4);
    const { a, p } = home(focus ? (step === 0 ? areas.filter((v) => v.near === active) : north) : step === 0 ? areas : rest);
    d.north = a.north;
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
      const counted = step < 3 || SINGHEALTH.includes(d.to);
      const [x, y] = spot(d, d.k), [tx, ty] = spot(d, Math.max(0, d.k - 0.07));
      const fade = Math.min(1, d.k * 8, (1 - d.k) * 10);
      ctx.fillStyle = ctx.strokeStyle = blue ? colors.accent : colors.control;
      ctx.globalAlpha = fade * (counted ? (blue ? 1 : 0.75) : 0.12);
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
      ctx.arc(368, 198, 20 + k * 230, 0, 6.283);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Chart: visits to SingHealth hospitals, built up by the steps ---------- */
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
  plot.innerHTML = `<svg viewBox="0 0 ${PW} ${PH}" role="img" aria-label="Simulated weekly visits to SingHealth emergency departments. Visits from the north and from everywhere else move together until a hospital opens in the north. Visits from the north then fall 30% below the expected path, while visits from everywhere else carry on.">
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
    for (const a of areas) a.el.classList.toggle("lit", step === 0 ? a.near === active : step > 1 && a.north);
    for (const [id, h] of Object.entries(HOSPITALS)) h.el.classList.toggle("on", step === 0 ? id === active : id === "woodlands");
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
