# PALECX website

Static site: `index.html`, `styles.css`, `script.js`. No build step, no dependencies.

Preview: `python3 -m http.server 8000` in this folder, then open http://localhost:8000.

Before publishing, set `CONTACT_EMAIL` at the top of `script.js` (currently a placeholder).
Deploys as-is to any static host (GitHub Pages, Netlify, Cloudflare Pages).
