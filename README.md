# Ventek Automation and Robotics — website

A multi-page corporate website (Home, About, Solutions, Projects, Facility, Contact) with a real-time 3D robotic welding cell on the home page.

## What to deploy

Upload the contents of **`site/`** to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, S3, cPanel or a plain web server).
There is no server code. Everything the pages need (3D engine, animation libraries, images) is inside `site/`.
The only external request is Google Fonts. All links are relative, so the site also works from a sub-folder.

## Editing

| What | Where |
|---|---|
| Page content | `pages/*.html` (one file per page; metadata in the comment on the first line) |
| Header, footer, call-to-action band, `<head>` | `pages/_header.html`, `pages/_footer.html`, `pages/_cta.html`, `pages/_head.html` |
| Styling (colours, spacing, responsive rules) | `site/assets/css/style.css` (brand colours are the CSS variables at the top) |
| Project portfolio (titles, customers, specs, images) | `src/data.js` → `PROJECTS` |
| Customer logos | `src/data.js` → `CLIENTS` (images in `site/assets/img/clients/`) |
| Scroll animation (line reveals, hero image, sideways gallery, process stack, industry previews, parallax) | `src/motion.js` |
| Menus, lightbox, filters, form, start-up order | `src/main.js` |

Do not edit `site/*.html` directly: they are generated from `pages/` by the build.

```bash
npm install        # first time only
npm run build      # pages/ -> site/*.html, src/ -> site/assets/js/app.js + home.js
npm run dev        # live dev server at http://localhost:5173
```

## Versions

| Version | Where | Look |
|---|---|---|
| v1 | tag `v1.0` (on `main`) | Single page. Clean corporate layout: light sections, Barlow headings |
| v2 | branch `v2` | Single page. Dark, type-led design with scroll-driven storytelling: pinned process sentence, word-by-word statement, sideways project gallery, scroll-reactive customer marquee. Archivo + IBM Plex Sans |
| v3 | branch `v3` | Single page. Light, corporate-industrial design: light 3D studio hero, 12-column grid with section labels on columns 1–4 and headings on 5–12, solutions accordion, process cards, project grid, navy plant band, full customer logo grid. Geist throughout |
| v4 | branch `v4` | v3's design as a multi-page site: six pages from shared partials, solution deep links, project filters, contact form preselected from the solutions page |
| v5 | branch `v5` | v4 without the 3D model: image-led and animated. Hero photo that opens to full width on scroll, headings revealed line by line, pinned sideways solutions gallery, sticky process image stack, industry list with cursor-following previews, parallax photo bands, page progress bar. Same grid, type and text as v4; honours reduced-motion settings |

Switch between them with `git checkout v1.0` / `v2` / `v3` / `v4` / `v5`, then `npm run build`.

v3 and v4 use two illustrative images generated for the site (`site/assets/img/generated/`: a robotic MIG welding close-up and a weld bead macro). They are generic, carry no logos, and are not presented as Ventek's own plant or projects; every project, plant and team photo is from Ventek's material.

## Notes

- **Contact form:** the site has no backend, so the form opens the visitor's email app with the enquiry addressed to `marketing@ventekautomation.com`. To collect submissions directly, point the form at a form service (Formspree, Netlify Forms, etc.) in `setupForm()` in `src/main.js`.
- **Social links:** the current site lists Facebook, Twitter and YouTube but their URLs weren't available, so they're not included. Add them to `pages/_footer.html`.
- **Domain:** canonical URLs and Open Graph tags assume `https://ventek.in/`.
- **Accessibility and performance:** respects `prefers-reduced-motion`, renders the 3D scene only while the hero is visible, lowers resolution automatically on slow devices, and falls back to a static image if WebGL 2 isn't available.
- All content, figures, project details and imagery come from the Ventek 2026 company deck and the existing ventek.in site.
- **Images:** project, solution and equipment images are AI-assisted re-renders of Ventek's own photos and CAD views (same equipment and layout, cleaner presentation), made with Codex. The team photo, certificates and all logos are the originals.
- **v5 photography:** the images in `site/assets/img/v5/` (hero, process steps, industries, plant band, call-to-action) are illustrative photographs generated with Codex in one consistent style. They show generic equipment with no logos or text and are not presented as Ventek's plant or projects; replace them with real photography from the Pune plant when it is available.
