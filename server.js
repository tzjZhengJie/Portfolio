// Local preview server. The live site is served by GitHub Pages, which maps
// /page to page.html in the same way.
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const pages = {
  '/': 'index.html',
  '/causal-inference': 'causal-inference.html',
  '/northern-shift': 'northern-shift.html',
  '/influencer-blind-spot': 'influencer-blind-spot.html',
  '/text-to-sql': 'text-to-sql.html',
  '/resume': 'resume.html',
  '/project': 'project.html',
  '/statistics': 'statistics.html',
  '/aiml': 'aiml.html',
  '/Crimerate': 'Crimerate.html',
  '/introab': 'introab.html',
  '/gameab': 'gameab.html',
  '/hackathon': 'hackathon.html',
};

app.use('/assets', express.static(path.join(__dirname, 'assets')));
app.use('/images', express.static(path.join(__dirname, 'images')));

for (const [route, file] of Object.entries(pages)) {
  app.get(route, (req, res) => res.sendFile(path.join(__dirname, file)));
}

app.use((req, res) => res.status(404).sendFile(path.join(__dirname, '404.html')));

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
