// Worker-to-job matching illustration. A crowd of example people is matched one
// at a time: their skills link to jobs that share them, and they walk to the best fit.
// Without motion, the finished match shows and "Next person" steps through them.
(() => {
  const root = document.querySelector("[data-match]");
  if (!root) return;
  const people = JSON.parse(root.querySelector("script").textContent);
  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const crowd = $$(".crowd svg"), skills = $$(".has li"), jobs = $$(".fits li"), links = $(".links");
  const [next, pause] = $$(".match-controls button");
  const moving = document.documentElement.classList.contains("motion");
  // Seconds at which each phase starts: step forward, skills, links, best job, walk over, course.
  const PHASES = [0, 0.6, 1.9, 3.2, 3.9, 5], LENGTH = 8.5;
  let now = 0, phase = 5, t = 0, walk;

  const draw = () => {
    const box = links.getBoundingClientRect();
    links.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    const mid = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2 - box.left; };
    links.innerHTML = people[now].jobs.flatMap(([, , shared], j) => shared.map((s) => {
      const a = mid(skills[s]), b = mid(jobs[j]), h = box.height;
      return `<path pathLength="1" class="${j === people[now].best ? "best" : ""}" d="M${a} 0C${a} ${h * 0.6} ${b} ${h * 0.4} ${b} ${h}"/>`;
    })).join("");
  };
  const set = (p) => {
    phase = p;
    root.dataset.phase = p;
    if (p !== 4 || !moving) return;
    // The person leaves the crowd and walks to the job.
    const from = crowd[people[now].spot].getBoundingClientRect(), to = jobs[people[now].best].querySelector("svg");
    const end = to.getBoundingClientRect();
    walk = to.animate([
      { transform: `translate(${from.left - end.left}px, ${from.top - end.top}px)` },
      { transform: `translate(${(from.left - end.left) * 0.4}px, ${(from.top - end.top) * 0.55}px) rotate(-5deg)`, offset: 0.5 },
      { transform: "none" },
    ], { duration: 900, easing: "cubic-bezier(0.5, 0, 0.2, 1)" });
  };
  const show = (i, p) => {
    walk?.cancel();
    now = i;
    const who = people[i];
    root.classList.add("swap");
    $(".who b").textContent = who.job;
    $(".who span").textContent = who.from;
    skills.forEach((li, k) => (li.textContent = who.skills[k]));
    jobs.forEach((li, j) => {
      const [field, title, shared] = who.jobs[j];
      li.querySelector("small").textContent = field;
      li.querySelector("b").textContent = title;
      li.querySelector("span").textContent = `Shares ${shared.length} of 3 skills`;
      li.classList.toggle("best", j === who.best);
      li.querySelector("use").setAttribute("href", crowd[who.spot].querySelector("use").getAttribute("href"));
    });
    $(".course b").textContent = who.course;
    // People matched earlier have already left the crowd.
    crowd.forEach((el, k) => {
      el.classList.toggle("now", k === who.spot);
      el.classList.toggle("gone", people.slice(0, i).some((q) => q.spot === k));
    });
    draw();
    t = PHASES[p];
    set(p);
    void root.offsetWidth;
    root.classList.remove("swap");
  };

  let running = false, paused = false, last = 0;
  const tick = (time) => {
    if (!running || paused) return;
    t += Math.min(0.05, (time - last) / 1000 || 0);
    last = time;
    if (t > LENGTH) show((now + 1) % people.length, 0);
    else if (phase < 5 && t >= PHASES[phase + 1]) set(phase + 1);
    requestAnimationFrame(tick);
  };
  const start = () => { last = performance.now(); requestAnimationFrame(tick); };
  const play = (on) => {
    paused = !on;
    pause.textContent = on ? "Pause motion" : "Resume motion";
    if (on && running) start();
  };

  $(".match-controls").hidden = false;
  next.addEventListener("click", () => show((now + 1) % people.length, moving && !paused ? 0 : 5));
  document.fonts.ready.then(draw);
  new ResizeObserver(draw).observe(links);
  if (!moving) return;
  pause.hidden = false;
  show(0, 0);
  pause.addEventListener("click", () => play(paused));
  new IntersectionObserver(([e]) => {
    const was = running;
    running = e.isIntersecting;
    if (running && !was && !paused) start();
  }, { threshold: 0.35 }).observe(root);
})();
