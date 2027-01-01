# chriszj.com

Chris Tan Zheng Jie's data analyst portfolio. Plain HTML, CSS and JavaScript with no build step.

- Pages are the `.html` files in the root. GitHub Pages serves `/project` from `project.html`.
- `assets/css/site.css` holds every style. Colours are the variables at the top.
- `assets/js/did.js` draws the difference-in-differences chart. Its data is simulated.
- `assets/js/areas.js` filters the work page by area.
- `assets/js/runs.js` runs the query tabs on the text-to-SQL page.
- `assets/js/motion.js` holds the home page scroll story, scroll reveals and page transitions. It does nothing when a visitor asks for reduced motion.
- `assets/Resume/Resume.pdf` is the public resume. Replace it in place, and keep phone numbers out of it.

Preview locally with `npm start`, then open http://localhost:3000.

The font is Archivo, under the SIL Open Font License (see `assets/fonts`).
