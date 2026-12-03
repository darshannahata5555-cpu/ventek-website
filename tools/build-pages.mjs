// Assembles site/*.html from pages/*.html plus shared partials (pages/_*.html).
// No dependencies: run with `node tools/build-pages.mjs` (npm run build does this).
//
// Each page starts with a JSON comment holding its metadata, e.g.
//   <!-- {"page": "about", "title": "About us", "description": "...", "path": "about.html"} -->
// Placeholders:  {{key}} -> page metadata   {{> name}} -> pages/_name.html
// Nav links carry data-page="..."; the one matching the page gets aria-current="page".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'pages');
const OUT = path.join(root, 'site');
const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');

const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.html') && !f.startsWith('_'));
for (const file of files) {
  const raw = read(file);
  const m = raw.match(/^<!--\s*(\{[\s\S]*?\})\s*-->\s*\n?/);
  if (!m) throw new Error(`${file}: missing metadata comment`);
  const meta = { path: file === 'index.html' ? '' : file, scripts: '', ...JSON.parse(m[1]) };
  meta.fullTitle = meta.page === 'home' ? meta.title : `${meta.title} | Ventek Automation and Robotics`;
  meta.scripts = (meta.js || []).map((s) => `  <script src="assets/js/${s}.js" defer></script>\n`).join('');

  let html = ['head', 'header'].map((p) => read(`_${p}.html`)).join('') + raw.slice(m[0].length) + read('_footer.html');
  // partials (one level of nesting is enough here)
  for (let i = 0; i < 2; i++) html = html.replace(/\{\{>\s*(\w+)\s*\}\}/g, (_, n) => read(`_${n}.html`));
  html = html.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in meta)) throw new Error(`${file}: no value for {{${k}}}`);
    return meta[k];
  });
  html = html.replaceAll(`data-page="${meta.page}"`, `data-page="${meta.page}" aria-current="page"`);
  fs.writeFileSync(path.join(OUT, file), html);
  console.log(`  site/${file}`);
}
