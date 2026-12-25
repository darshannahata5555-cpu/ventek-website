# Ventek Automation and Robotics — website

A single-page corporate website with a real-time 3D robotic welding cell in the hero.

## What to deploy

Upload the contents of **`site/`** to any static host (Netlify, Vercel, Cloudflare Pages, S3, cPanel or a plain web server).
There is no server code. Everything the page needs (3D engine, animation libraries, images) is inside `site/`.
The only external request is Google Fonts.

`site/index.html` also opens straight from disk (double-click), but for the 3D scene to render at full quality, serve it over http(s).

## Editing

| What | Where |
|---|---|
| Page text, sections, contact details | `site/index.html` |
| Styling (colours, spacing, responsive rules) | `site/assets/css/style.css` (brand colours are the CSS variables at the top) |
| Project portfolio (titles, customers, specs, images) | `src/data.js` → `PROJECTS` |
| Customer logo wall | `src/data.js` → `CLIENTS` (images in `site/assets/img/clients/`) |
| 3D welding cell | `src/robot.js` |
| Scroll animations, menu, lightbox, form | `src/main.js` |

After changing anything in `src/`, rebuild the bundle:

```bash
npm install        # first time only
npm run build      # writes site/assets/js/app.js
npm run dev        # live dev server at http://localhost:5173
```

## Versions

| Version | Where | Look |
|---|---|---|
| v1 | tag `v1.0` (on `main`) | Clean corporate layout: light sections, Barlow headings |
| v2 | branch `v2` | Dark, type-led design with scroll-driven storytelling: pinned process sentence, word-by-word statement, sideways project gallery, scroll-reactive customer marquee. Archivo + IBM Plex Sans |
| v3 | branch `v3` | Light, corporate-industrial design: light 3D studio hero, 12-column grid with section labels aligned left and headings on columns 5–12, solutions accordion, process cards, project grid, navy plant band, full customer logo grid. Geist throughout |
| v8 | branch `v8` | v3 with the client's reviewed content (December 2026): new headline and About text, updated team and plant figures, customer names removed from projects |
| v9 | branch `v9` | v8 with the hero welding robot rebuilt in realistic proportions (slimmer base and arms, larger wrist and torch, robot sized to the table) |

Switch between them with `git checkout v1.0` / `git checkout v2` / `git checkout v3`, then `npm run build`.

v3 uses two illustrative images generated for the site (`site/assets/img/generated/`: a robotic MIG welding close-up and a weld bead macro). They are generic, carry no logos, and are not presented as Ventek's own plant or projects; every project, plant and team photo is from Ventek's material.

## Notes

- **Contact form:** the site has no backend, so the form opens the visitor's email app with the enquiry addressed to `marketing@ventekautomation.com`. To collect submissions directly, point the form at a form service (Formspree, Netlify Forms, etc.) in `setupForm()` in `src/main.js`.
- **Social links:** the current site lists Facebook, Twitter and YouTube but their URLs weren't available, so they're not included. Add them to the footer in `index.html`.
- **Domain:** the canonical URL and Open Graph tags in `index.html` assume `https://ventek.in/`.
- **Accessibility and performance:** respects `prefers-reduced-motion`, renders the 3D scene only while the hero is visible, lowers resolution automatically on slow devices, and falls back to a static image if WebGL 2 isn't available.
- All content, figures, project details and imagery come from the Ventek 2026 company deck and the existing ventek.in site.
- **Images:** project, solution and equipment images are AI-assisted re-renders of Ventek's own photos and CAD views (same equipment and layout, cleaner presentation), made with Codex. The team photo, certificates and all logos are the originals.
