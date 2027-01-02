# chriszj.com

Chris Tan Zheng Jie's data analyst portfolio. Plain HTML, CSS and JavaScript with no build step.

- Pages are the `.html` files in the root. GitHub Pages serves `/project` from `project.html`.
- `assets/css/site.css` holds every style. Colours are the variables at the top.
- `assets/js/did.js` draws the difference-in-differences chart. Its data is simulated.
- `assets/js/areas.js` filters the work page by area.
- `assets/js/runs.js` runs the query tabs on the text-to-SQL page.
- `assets/js/map.js` runs the Singapore map on the Northern Shift page. Every dot is simulated. The coastline is simplified from @react-map/singapore (MIT, by shubhexists), lined up against OpenStreetMap, and split by straight-line distance to each hospital.
- `assets/js/resume.js` filters the resume page by skill. The PDF in `assets/Resume` is offered there as a download, so keep the two in step.
- `assets/js/motion.js` holds the home page scroll story, scroll reveals and page transitions. It does nothing when a visitor asks for reduced motion. On short screens the home page shows the static chart instead of the scroll story.
- `assets/Resume/Resume.pdf` is the public resume. Replace it in place, and keep phone numbers out of it.

Pages load CSS and JavaScript with a version, such as `site.css?v=1a2b3c4d`. Browsers keep these files for about ten minutes, so change the version in every page whenever you edit one. Otherwise returning visitors get the new page with the old styles.

Preview locally with `npm start`, then open http://localhost:3000.

The font is Archivo, under the SIL Open Font License (see `assets/fonts`).
