// Home page story: one set of records travels through the data lifecycle as you scroll.
// Swarm, ingest, store, build, sync, experiment. Every record is simulated.
// Without motion, or on short screens, the page shows the same five steps as a static row.
(() => {
  const root = document.documentElement;
  const story = document.querySelector("[data-story]");
  if (!story || !root.classList.contains("pinned")) return;
  const stage = story.querySelector(".stage");
  const canvas = story.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const copy = story.querySelector(".hero-copy");
  const actions = copy.querySelector(".actions");
  const scenes = [...story.querySelectorAll(".scenes li")];
  const steps = [...story.querySelectorAll(".steps button")];
  const rail = story.querySelector(".steps");
  const pause = story.querySelector(".pause");

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => v * v * (3 - 2 * v);
  const between = (p, a, b) => ease(clamp((p - a) / (b - a)));
  const mix = (a, b, k) => a + (b - a) * k;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  // Scroll position where each step's caption appears, and where its button lands.
  const STOPS = [0.07, 0.26, 0.44, 0.62, 0.8];
  const LAND = [0.19, 0.38, 0.56, 0.74, 0.96];
  const SPAN = 0.11, LAG = 0.04;
  const SOURCES = ["App events", "Payments", "Records", "Sheets"];
  const LANES = [0.13, 0.38, 0.62, 0.87];
  const CLEAN = 0.32, JOIN = 0.54, SUM = 0.74, FROM = 0.06, TO = 0.94;

  /* ---------- Records ---------- */
  const count = innerWidth < 760 ? 900 : 1800;
  const dots = Array.from({ length: count }, (_, i) => ({
    lane: i % 4, bad: i % 11 === 5, seed: Math.random(), noise: Math.max(-2, Math.min(2, gauss())),
    a: Math.random() * Math.PI * 2, r: Math.sqrt(Math.random()), depth: Math.random(),
    lag: Math.random() * LAG, born: Math.random() * 0.9, px: 0, py: 0,
  }));

  // Storage: a grid cut to the shape of a cloud, filled one source at a time.
  const PUFFS = [[-0.29, 0.1, 0.18], [-0.1, -0.06, 0.25], [0.16, 0, 0.21], [0.33, 0.13, 0.15]];
  const FLOOR = 0.28;
  const inCloud = (x, y) =>
    y < FLOOR && (PUFFS.some(([a, b, r]) => Math.hypot(x - a, y - b) < r) || (y > 0.1 && x > -0.29 && x < 0.33));
  let pitch = 0.05, cells = [];
  while (cells.length < count) {
    pitch *= 0.985;
    cells = [];
    for (let y = -0.3; y < FLOOR - 0.02; y += pitch)
      for (let x = -0.46; x < 0.47; x += pitch) if (inCloud(x * 1.05, y * 1.05)) cells.push([x, y]);
  }
  [...dots].sort((a, b) => a.lane - b.lane).forEach((d, i) => (d.cell = cells[Math.floor((i / count) * cells.length)]));

  // Dashboard: good records share out between three charts.
  const good = dots.filter((d) => !d.bad);
  const TREND = innerWidth < 760 ? 26 : 40, BARS = 5, COHORTS = 6;
  const tally = [0, 0, 0];
  good.forEach((d, i) => {
    d.tile = [0, 1, 0, 2, 0, 1, 2, 0, 1, 2][i % 10];
    d.n = tally[d.tile]++;
  });
  const cohortCells = [];
  for (let r = 0; r < COHORTS; r++) for (let c = 0; c < COHORTS - r; c++) cohortCells.push([c, r]);

  const perCell = tally[2] >= cohortCells.length * 12 ? 12 : 8;

  // Experiment: two groups, the second shifted to the right.
  const BINS = innerWidth < 760 ? 44 : 110, LIFT = 1.1;
  const stacks = [new Array(BINS).fill(0), new Array(BINS).fill(0)];
  // Running share of each group per bin: a bell curve with a little noise.
  const shares = stacks.map((_, g) => {
    let sum = 0;
    const w = stacks[g].map((_, b) => {
      const v = ((b + 0.5) / BINS) * (5.5 + LIFT) - 2.75 - g * LIFT;
      return (sum += Math.exp((-v * v) / 2) * (0.86 + Math.random() * 0.28));
    });
    return w.map((v) => v / sum);
  });
  good.forEach((d, i) => {
    d.group = i % 2;
    d.bin = shares[d.group].findIndex((v) => v >= (Math.floor(i / 2) + 0.5) / Math.ceil(good.length / 2));
    d.up = stacks[d.group][d.bin]++;
  });
  const tallest = Math.max(...stacks.flat());
  const meanAt = (g) => ((g ? LIFT : 0) + 2.75) / (5.5 + LIFT);

  /* ---------- Layout ---------- */
  let W = 0, H = 0, hubX = 0, hubY = 0, textEnd = 0, textEdge = 0, headHeight = 0, narrow = false, colors = {}, box = {}, dash = {};
  const probe = document.createElement("i");
  probe.hidden = true;
  stage.append(probe);
  const readColors = () => {
    for (const c of ["accent", "link", "control", "effect", "ink", "ink-2", "line", "raised", "bg"]) {
      probe.style.color = `var(--${c})`;
      colors[c] = getComputedStyle(probe).color;
    }
  };
  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    W = stage.clientWidth; H = stage.clientHeight; narrow = W <= 768;
    canvas.width = W * ratio; canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const wrap = copy.parentElement, style = getComputedStyle(wrap), r = wrap.getBoundingClientRect();
    const left = r.left + parseFloat(style.paddingLeft), right = r.right - parseFloat(style.paddingRight);
    headHeight = parseFloat(getComputedStyle(stage).top);
    textEdge = narrow ? 0 : left + copy.querySelector("h1").offsetWidth;
    // On phones the swarm fills the space under the buttons; elsewhere it sits beside the text.
    textEnd = actions.offsetTop + actions.offsetHeight + 16;
    hubX = W * (narrow ? 0.5 : 0.72);
    hubY = narrow ? (textEnd + H) / 2 : H * 0.54;
    // The drawing sits between the tallest caption and the step buttons.
    const caption = Math.max(...scenes.map((li) => li.offsetTop + li.offsetHeight)) + scenes[0].parentElement.offsetTop;
    const top = caption + (narrow ? 20 : 28), bottom = H - rail.offsetHeight - (narrow ? 26 : 36);
    box = { x: left, y: top, w: right - left, h: bottom - top };
  };
  // u runs along the flow and v across it: left to right on wide screens, downward on phones.
  const X = (u, v) => box.x + (narrow ? v : u) * box.w;
  const Y = (u, v) => box.y + (narrow ? u : v) * box.h;

  const cloudAt = (o2, o3) => {
    const small = Math.min(box.w * 0.34, box.h * (narrow ? 0.36 : 0.5), 190);
    const big = Math.min(box.w, box.h * 1.55);
    const u = o3 > 0 ? mix(0.5, FROM, o3) : mix(TO, 0.5, o2);
    const size = mix(small, big, o3 > 0 ? 1 - o3 : o2);
    return { x: Math.min(Math.max(X(u, 0.5), box.x + 0.48 * size), box.x + box.w - 0.49 * size), y: Y(u, 0.5) + size * 0.02, s: size };
  };
  const dashAt = (o4) => {
    const sw = narrow ? 92 : 128, sh = narrow ? 58 : 84;
    const w = mix(sw, Math.min(box.w, 980), o4), h = mix(sh, box.h, o4);
    const u = mix(TO, 0.5, o4);
    const x = Math.min(X(u, 0.5) - w / 2, box.x + box.w - w), y = Math.min(Y(u, 0.5) - h / 2, box.y + box.h - h);
    const g = mix(4, narrow ? 10 : 16, o4), head = mix(0, narrow ? 26 : 32, o4);
    const iw = w - g * 2, ih = h - head - g * (o4 > 0 ? mix(2, 1, o4) : 2), iy = y + head + (1 - o4) * g;
    const tile = (a, b, c, d) => ({ x: x + g + a * iw + (a ? g / 2 : 0), y: iy + b * ih + (b ? g / 2 : 0), w: c * iw - (c < 1 ? g / 2 : 0), h: d * ih - (d < 1 ? g / 2 : 0) });
    const tiles = narrow
      ? [tile(0, 0, 1, 0.5), tile(0, 0.5, 0.5, 0.5), tile(0.5, 0.5, 0.5, 0.5)]
      : [tile(0, 0, 0.58, 1), tile(0.58, 0, 0.42, 0.5), tile(0.58, 0.5, 0.42, 0.5)];
    return { x, y, w, h, head, tiles };
  };
  // Space for marks inside a tile, under its title.
  const inner = (t) => ({ x: t.x + 14, y: t.y + 36, w: t.w - 28, h: t.h - 50 });

  /* ---------- Where a record sits in each step ---------- */
  let clock = 0, sync = 0, syncing = 0;
  const wave = (n, k) => 0.5 + 0.5 * Math.sin(n * 12.9898 + k * 4.1);
  // Dashboard values move to a new reading on every sync.
  const reading = (n) => mix(wave(n, sync), wave(n, sync + 1), syncing);
  const trend = (c) => {
    const k = c / (TREND - 1);
    return 0.3 + 0.42 * k + 0.09 * Math.sin(k * 9) + 0.16 * (reading(Math.floor(c / 4) + 3) - 0.5) * k;
  };
  const bar = (b) => 0.9 - b * 0.14 + 0.14 * (reading(b + 40) - 0.5);
  const out = { x: 0, y: 0, a: 1, r: 2, c: "" };
  const put = (x, y, a, r, c) => { out.x = x; out.y = y; out.a = a; out.r = r; out.c = c; };
  const hue = (d) => (d.bad ? colors.effect : d.lane === 1 ? colors.control : d.lane === 2 ? colors.link : colors.accent);

  const place = [
    // A slowly turning, tilted swarm
    (d, age) => {
      const a = d.a + clock * 0.07 * (1.5 - d.r);
      const rx = W * (narrow ? 0.62 : 0.4), ry = narrow ? (H - textEnd) * 0.6 : H * 0.44;
      const enter = 1 + (1 - ease(clamp((age - d.born * 0.5) / 0.5))) * 1.6;
      const x = hubX + Math.cos(a) * d.r * rx * enter + Math.sin(clock * 0.8 + d.a * 5) * 10;
      const y = hubY + (Math.sin(a + 0.5) * d.r * ry + Math.sin(a * 3 + clock * 0.3) * ry * 0.13) * enter;
      // Keep the loose swarm off the words and the step buttons.
      const clear = narrow ? clamp((y - textEnd) / 24) : 0.16 + 0.84 * clamp((x - textEdge + 60) / 120);
      put(x, y, (0.3 + d.depth * 0.7) * clear, 2 * (0.6 + d.depth * 1.1), hue(d));
    },
    // Ingest: four messy streams pour into the cloud
    (d) => {
      const q = (d.seed + clock * (0.05 + d.depth * 0.03)) % 1;
      const u = mix(narrow ? 0.07 : 0.11, TO, q), k = between(u, 0.3, 0.88);
      const v = mix(LANES[d.lane], 0.5, k) + d.noise * mix(0.036, 0.012, k) + Math.sin(clock * 1.5 + d.a) * 0.008;
      put(X(u, v), Y(u, v), clamp(q / 0.04) * clamp((1 - q) / 0.06), 1.3 + d.depth * 1.3, hue(d));
    },
    // Store: sorted rows inside the cloud
    (d, age, c) => {
      const lift = Math.sin(clock * 1.1 + d.cell[0] * 7) * 0.003;
      put(c.x + d.cell[0] * c.s, c.y + (d.cell[1] + lift) * c.s, 0.95, Math.min(3.2, pitch * c.s * 0.34), hue(d));
    },
    // Build: through clean, join and aggregate. Records that fail a check drop out.
    (d) => {
      const q = (d.seed + clock * 0.055) % 1;
      let u = mix(FROM, TO, q), a = clamp(q / 0.05) * clamp((1 - q) / 0.05);
      const tidy = u > CLEAN ? 1 : 0;
      let v = mix(0.5, LANES[d.lane], between(u, 0.08, 0.25));
      v += d.noise * (tidy ? 0.004 : 0.03 * between(u, 0.08, 0.2));
      if (d.bad && tidy) {
        const f = (u - CLEAN) / 0.24;
        u = CLEAN + 0.06 + f * 0.05;
        v += f * f * 0.34;
        a *= clamp(1.15 - f) * clamp((1 - v) / 0.06);
      } else if (u > SUM) v = 0.5 + d.noise * 0.006;
      else if (u > JOIN) v = (d.lane < 2 ? 0.36 : 0.64) + d.noise * 0.005;
      put(X(u, v), Y(u, v), a, tidy ? 2 : 1.3 + d.depth * 1.2, tidy && !d.bad ? colors.accent : hue(d));
    },
    // Sync: records become the marks on a dashboard
    (d) => {
      if (d.bad) return put(X(0.4, 0.9), Y(0.4, 0.9), 0, 1, colors.effect);
      const t = inner(dash.tiles[d.tile]);
      if (d.tile === 0) {
        const c = d.n % TREND, rows = Math.ceil(tally[0] / TREND), k = (Math.floor(d.n / TREND) + 0.5) / rows;
        put(t.x + (c + 0.5) * (t.w / TREND), t.y + t.h * (1 - k * trend(c)), 0.35 + 0.6 * k, 2, colors.accent);
      } else if (d.tile === 1) {
        const thick = 4, per = Math.ceil(tally[1] / BARS / thick), b = d.n % BARS, j = Math.floor(d.n / BARS);
        const row = t.h / BARS, k = (Math.floor(j / thick) + 0.5) / per;
        put(t.x + k * bar(b) * t.w, t.y + row * (b + 0.5) + ((j % thick) - 1.5) * Math.min(5, row * 0.17), 0.95, narrow ? 1.5 : 1.9, b ? colors.control : colors.accent);
      } else {
        const [c, r] = cohortCells[d.n % cohortCells.length], j = Math.floor(d.n / cohortCells.length) % perCell;
        const cw = t.w / COHORTS, ch = t.h / COHORTS;
        put(t.x + cw * (c + 0.14 + 0.24 * (j % 4)), t.y + ch * (r + 0.22 + 0.27 * Math.floor(j / 4)), clamp(1 - c * 0.17 + 0.16 * (reading(c * 7 + r) - 0.5)), narrow ? 1.3 : 1.8, colors.accent);
      }
    },
    // Experiment: the same records in two groups
    (d) => {
      if (d.bad) return put(X(0.4, 0.9), Y(0.4, 0.9), 0, 1, colors.effect);
      const room = box.h / 2 - 34, dy = Math.min(room / tallest, 7), cw = box.w / BINS;
      const base = box.y + (d.group ? box.h : box.h / 2 - 14);
      put(box.x + (d.bin + 0.5) * cw, base - (d.up + 0.5) * dy, 0.95, Math.min(2.6, dy * 0.42, cw * 0.42), d.group ? colors.accent : colors.control);
    },
  ];

  /* ---------- Drawing ---------- */
  const text = (s, x, y, align = "left", color = colors["ink-2"], font = "13px") => {
    ctx.font = `${font} Archivo, sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  };
  const panel = (x, y, w, h, r, fill = colors.raised) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };
  const cloudShape = (c, grow, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.rect(c.x - 0.29 * c.s, c.y, 0.62 * c.s, FLOOR * c.s + grow);
    for (const [a, b, r] of PUFFS) {
      ctx.moveTo(c.x + a * c.s, c.y + b * c.s);
      ctx.arc(c.x + a * c.s, c.y + b * c.s, r * c.s + grow, 0, 6.283);
    }
    ctx.fill();
  };

  function paint(p, age) {
    const o = [1, ...STOPS.map((s) => between(p, s - 0.03, s - 0.03 + SPAN))];
    ctx.clearRect(0, 0, W, H);
    const turn = clock / 3.2;
    sync = Math.floor(turn);
    syncing = ease(clamp((turn - sync) / 0.3));
    const cloud = cloudAt(o[2], o[3]);
    dash = dashAt(o[4]);

    // Cloud
    const cloudy = o[1] * (1 - o[4]);
    if (cloudy > 0) {
      ctx.globalAlpha = cloudy;
      cloudShape(cloud, 2, colors.control);
      // Clear the inside first, so the outline does not show through as it fades.
      ctx.globalAlpha = 1;
      cloudShape(cloud, 0, colors.bg);
      ctx.globalAlpha = cloudy;
      cloudShape(cloud, 0, colors.raised);
    }
    // Dashboard frame
    const board = o[3] * (1 - o[5]);
    if (board > 0) {
      ctx.globalAlpha = board;
      panel(dash.x, dash.y, dash.w, dash.h, 10, colors.bg);
      for (const t of dash.tiles) panel(t.x, t.y, t.w, t.h, mix(2, 6, o[4]));
      const words = board * between(p, 0.67, 0.72);
      if (words > 0) {
        ctx.globalAlpha = words;
        ["Active users", narrow ? "By channel" : "Revenue by channel", narrow ? "Retention" : "Retention by cohort"].forEach((s, i) =>
          text(s, dash.tiles[i].x + 14, dash.tiles[i].y + 23, "left", colors.ink, "600 13px"));
        const busy = syncing < 1;
        text(busy ? "Syncing" : "Up to date", dash.x + dash.w - 16, dash.y + (narrow ? 18 : 21), "right");
        ctx.beginPath();
        ctx.arc(dash.x + dash.w - 16 - ctx.measureText(busy ? "Syncing" : "Up to date").width - 11, dash.y + (narrow ? 13.5 : 16.5), busy ? 3 + 2 * Math.sin(syncing * 3.14) : 3, 0, 6.283);
        ctx.fillStyle = colors.accent;
        ctx.fill();
      }
    }

    // Records
    for (const d of dots) {
      // Steps never overlap, so a record only ever moves between two places.
      let k = 0, f = 0;
      for (; k < 5; k++) {
        f = between(p, STOPS[k] - 0.03 + d.lag, STOPS[k] - 0.03 + d.lag + SPAN - LAG);
        if (f < 1) break;
      }
      place[k](d, age, cloud);
      let { x, y, a, r, c } = out;
      if (f > 0 && k < 5) {
        place[k + 1](d, age, cloud);
        const bow = Math.sin(f * Math.PI) * (d.depth - 0.5) * 90;
        x = mix(x, out.x, f) + bow * 0.4; y = mix(y, out.y, f) + bow;
        a = mix(a, out.a, f); r = mix(r, out.r, f);
        if (f > 0.5) c = out.c;
      }
      if (pointer) {
        const dx = x - pointer.x, dy = y - pointer.y, q = Math.hypot(dx, dy), R = k ? 70 : 110;
        const push = q < R && q > 0.1 ? (1 - q / R) ** 2 * (k ? 30 : 60) / q : 0;
        d.px += (dx * push - d.px) * 0.18;
        d.py += (dy * push - d.py) * 0.18;
      } else { d.px *= 0.9; d.py *= 0.9; }
      a *= clamp(age * 3 - d.born);
      if (a < 0.01) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x + d.px, y + d.py, r, 0, 6.283);
      ctx.fill();
    }

    // Source names
    const named = between(p, 0.1, 0.15) * (1 - between(p, 0.23, 0.27));
    if (named > 0) {
      ctx.globalAlpha = named;
      SOURCES.forEach((s, i) => text(s, narrow ? X(0, LANES[i]) : box.x, narrow ? box.y + 10 : Y(0, LANES[i]) + 5, narrow ? "center" : "left", colors.ink, narrow ? "600 13px" : "600 15px"));
    }
    // Pipeline jobs, drawn over the records so each one goes in messy and comes out changed
    const jobs = between(p, 0.46, 0.52) * (1 - between(p, 0.59, 0.64));
    if (jobs > 0)
      [[CLEAN, "Clean", 1], [JOIN, "Join", 0.86], [SUM, "Aggregate", 0.5]].forEach(([u, name, size], i) => {
        const w = narrow ? box.w * Math.max(size, 0.42) : 104, h = narrow ? 34 : box.h * size;
        const x = X(u, 0.5) - w / 2, y = Y(u, 0.5) - h / 2;
        ctx.globalAlpha = jobs;
        panel(x, y, w, h, 8);
        text(name, x + w / 2, y + h / 2 + 3, "center", colors.ink, "600 15px");
        // Each job's run, one after the other
        const run = clamp(((clock / 4) % 1) * 3.6 - i), long = 56;
        ctx.fillStyle = colors.line;
        ctx.fillRect(x + w / 2 - long / 2, y + h / 2 + 10, long, 2.5);
        ctx.fillStyle = colors.accent;
        ctx.fillRect(x + w / 2 - long / 2, y + h / 2 + 10, long * run, 2.5);
      });
    // Trend line on the dashboard
    const lined = between(p, 0.7, 0.75) * (1 - between(p, 0.77, 0.79));
    if (lined > 0) {
      const t = inner(dash.tiles[0]);
      ctx.globalAlpha = lined;
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let c = 0; c < TREND; c++) ctx.lineTo(t.x + (c + 0.5) * (t.w / TREND), t.y + t.h * (1 - trend(c)) - 3);
      ctx.stroke();
    }
    // Group names, averages and the lift between them
    const tested = between(p, 0.87, 0.91);
    if (tested > 0) {
      const mid = box.y + box.h / 2 - 14, low = box.y + box.h, a = box.x + meanAt(0) * box.w, b = box.x + meanAt(1) * box.w;
      ctx.globalAlpha = tested;
      text("Current version", box.x, box.y + 14, "left", colors.ink, "600 15px");
      text("New idea", box.x, mid + 34, "left", colors.ink, "600 15px");
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const y of [mid, low]) { ctx.moveTo(box.x, y + 1); ctx.lineTo(box.x + box.w, y + 1); }
      ctx.stroke();
      const grow = between(p, 0.9, 0.95);
      ctx.strokeStyle = colors.ink;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(a, box.y + 6); ctx.lineTo(a, mid + 20);
      ctx.moveTo(b, mid + 20); ctx.lineTo(b, low);
      ctx.stroke();
      ctx.setLineDash([]);
      if (grow > 0) {
        const tip = mix(a, b, grow), y = mid + 20;
        ctx.globalAlpha = grow;
        ctx.strokeStyle = ctx.fillStyle = colors.effect;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(tip - 6, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tip, y); ctx.lineTo(tip - 10, y - 6); ctx.lineTo(tip - 10, y + 6); ctx.fill();
        text("Lift", b + 10, y + 6, "left", colors.ink, `650 ${narrow ? 17 : 20}px`);
      }
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Scroll ---------- */
  let pointer = null, shown = 0, last = 0, running = false, paused = false, began = 0, scene = -2;
  const travel = () => story.offsetHeight - stage.offsetHeight;
  const progress = () => clamp((headHeight - story.getBoundingClientRect().top) / travel());
  function caption(p) {
    const fade = clamp(1 - p / 0.06);
    copy.style.opacity = fade;
    copy.style.transform = `translateY(${-60 * (1 - fade)}px)`;
    copy.style.pointerEvents = fade < 0.5 ? "none" : "";
    rail.style.opacity = clamp((p - 0.03) / 0.04);
    const now = STOPS.filter((s) => p >= s).length - 1;
    if (now === scene) return;
    scene = now;
    scenes.forEach((li, i) => {
      li.classList.toggle("on", i === now);
      li.classList.toggle("past", i < now);
    });
    steps.forEach((b, i) => {
      b.classList.toggle("done", i <= now);
      if (i === now) b.setAttribute("aria-current", "step");
      else b.removeAttribute("aria-current");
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
    paint(shown, clamp((clock - began) / 1.8));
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
  document.fonts?.ready.then(resize);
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
  steps.forEach((b, i) => b.addEventListener("click", () => {
    scrollTo({ top: story.getBoundingClientRect().top + scrollY - headHeight + travel() * LAND[i] });
  }));
  copy.addEventListener("focusin", () => { if (progress() > 0.05) story.scrollIntoView(); });
  // Tabbing into the steps from the top brings them into view.
  rail.addEventListener("focusin", (e) => { if (progress() < 0.06 && e.target.matches(":focus-visible")) e.target.click(); });
  pause.addEventListener("click", () => {
    paused = !paused;
    pointer = null;
    pause.textContent = paused ? "Resume motion" : "Pause motion";
  });
})();
